/**
 * @file CreateSocietyModal.js
 * Multi-step modal overlay for registering a new housing society on ResidentOne.
 *
 * Visibility & Store:
 * - Controlled globally by `useSocietyModalStore` (`isOpen`, `close`), allowing
 *   any landing CTA or the `/create-society` route to launch it as an overlay.
 *
 * API Integration:
 * - Calls `registerSociety(payload)` from `../../lib/societies` on final submission
 *   and surfaces server validation errors via `extractApiError` / `extractFieldErrors`.
 *
 * User Flow:
 * - Step 1: Core society details, subscription duration, contact person, promo code
 *   via `SocietyFormFields`. Non-apartment societies submit directly from Step 1
 *   (except `"mixed"`, which is treated as apartment-like and continues to Step 2).
 * - Step 2 (apartment & mixed only): Wing/floor configuration via `StructureBuilder`,
 *   auto-computing `totalUnits` and generating the flat numbering structure.
 * - Step 3: Confirmation summary (`SuccessPanel`) showing registration ID and status.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { registerSociety, extractApiError, extractFieldErrors } from "../../lib/societies";
import { getSavedReferralCode } from "../../lib/referralAttribution";
import { trackFreelancerEvent } from "../../lib/freelancers";
import SocietyFormFields, { validateSocietyForm, toApiPayload, EMPTY_SOCIETY_FORM } from "./SocietyFormFields";
import StructureBuilder, { computeStructureTotal } from "./StructureBuilder";
import useSocietyModalStore from "../../stores/societyModal.store";

/**
 * Confirmation view displayed on Step 3 after a successful registration request.
 * Shows the returned registration ID and pending review status, plus a Done button
 * wired to close the modal and return the user to the home route.
 */
function SuccessPanel({ result, onClose }) {
  return (
    <div className="w-full text-center py-2">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-tertiary-fixed">
        <span className="material-symbols-outlined text-[36px] text-on-tertiary-fixed">check_circle</span>
      </div>
      <h2 className="font-headline-lg text-headline-lg text-on-surface mb-2">Registration Submitted</h2>
      <p className="font-body-md text-body-md text-on-surface-variant mb-4">Your society has been submitted. Our team will review and activate it.</p>
      {result?.societyId && (
        <div className="mb-4 inline-flex flex-col items-center gap-1 rounded-xl border border-outline-variant bg-surface-container-low px-6 py-4">
          <span className="text-label-sm uppercase tracking-widest text-outline">Registration ID</span>
          <span className="text-body-md font-semibold text-on-surface break-all">{result.societyId}</span>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-secondary-fixed px-3 py-0.5 text-label-sm font-semibold capitalize text-on-secondary-fixed">Status: {result.status}</span>
        </div>
      )}
      <button onClick={onClose} className="mt-2 bg-inverse-surface text-white font-label-md text-label-md px-6 py-3 rounded-lg hover:bg-primary transition-colors">Done</button>
    </div>
  );
}

export default function CreateSocietyModal() {
  // Global modal visibility state and close action from Zustand store.
  const isOpen = useSocietyModalStore((s) => s.isOpen);
  const close = useSocietyModalStore((s) => s.close);
  const navigate = useNavigate();

  // Wizard state: 1 = Society Details, 2 = Wings & Floors (structure), 3 = Success.
  const [step, setStep] = useState(1);
  const [values, setValues] = useState(EMPTY_SOCIETY_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [result, setResult] = useState(null);

  // Default wing configuration seeded with Wing A (ground floor = 2, floors 1-4 = 4 each)
  // so users can immediately preview realistic apartment numbering before customizing.
  const [wings, setWings] = useState([{ name: "A", floors: 4, hasGround: true, groundFlats: 2, defaultPerFloor: 4, numberingMode: "floor_based", perFloorMap: {}, showAdvanced: false }]);
  const [globalNumbering, setGlobalNumbering] = useState("floor_based");

  const societyType = values.societyType;
  // Apartment and mixed societies both advance to Step 2 to configure wings and floors.
  const isApartmentLike = societyType === "apartment" || societyType === "mixed";

  // Lock background page scrolling while the modal overlay is open, and auto-fill
  // any saved referral/freelancer link attribution code into the form.
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      const savedCode = getSavedReferralCode();
      if (savedCode) {
        setValues((prev) => (prev.referralCode ? prev : { ...prev, referralCode: savedCode }));
        trackFreelancerEvent(savedCode, "FORM_OPENED");
      }
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  // Reset transient wizard state shortly after closing so the exit transition finishes
  // before swapping content back to Step 1. Form values and wing config remain intact.
  useEffect(() => {
    if (!isOpen) {
      // reset on close after animation
      const t = setTimeout(() => {
        setStep(1);
        setResult(null);
        setFormError("");
        setErrors({});
      }, 200);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Updates a single form field and clears any stale field-level or banner error
  // tied to the user's previous submission attempt.
  const handleChange = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (formError) setFormError("");
  };

  // Validates Step 1 fields before advancing. Apartment/mixed societies proceed to
  // the Wing & Floor builder; row-house societies submit straight from Step 1.
  const handleNext = () => {
    const validationErrors = validateSocietyForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    if (isApartmentLike) setStep(2);
    else handleSubmit();
  };

  // Strips UI-only flags (`showAdvanced`), coerces numeric/boolean fields, normalizes
  // wing names to uppercase, and drops incomplete wings before sending to the API.
  // Returns null for non-apartment societies or when no valid wings remain.
  const buildStructure = () => {
    if (!isApartmentLike) return null;
    const cleaned = wings.map((w) => {
      const { showAdvanced, ...rest } = w;
      // Normalize: ensure floors int, etc.
      return {
        name: String(rest.name).trim().toUpperCase(),
        floors: Number(rest.floors),
        hasGround: Boolean(rest.hasGround),
        groundFlats: Number(rest.groundFlats),
        defaultPerFloor: Number(rest.defaultPerFloor),
        numberingMode: rest.numberingMode || globalNumbering,
        perFloorMap: rest.perFloorMap || {},
      };
    }).filter((w) => w.name && w.floors > 0);
    if (cleaned.length === 0) return null;
    return { wings: cleaned, numberingMode: globalNumbering };
  };

  // Final registration submission handler. Re-validates Step 1 fields, ensures the
  // wing configuration produces at least one unit for apartment-like societies,
  // merges computed structure/totalUnits into the payload, and handles API errors.
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setFormError("");
    const validationErrors = validateSocietyForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStep(1);
      return;
    }
    if (isApartmentLike) {
      const structure = buildStructure();
      if (!structure || structure.wings.length === 0) {
        setFormError("Please configure at least one wing.");
        return;
      }
      const { total } = computeStructureTotal(structure.wings, structure.numberingMode);
      if (total <= 0) {
        setFormError("Wing configuration yields 0 units. Check per-floor counts.");
        return;
      }
    }
    setLoading(true);
    try {
      const structure = buildStructure();
      const payload = toApiPayload(values);
      if (structure) {
        payload.structure = structure;
        const { total } = computeStructureTotal(structure.wings, structure.numberingMode);
        payload.totalUnits = total;
      }
      const response = await registerSociety(payload);
      setResult(response.data.data);
      setStep(3);
    } catch (err) {
      // Merge server-side field errors into local state and return to Step 1 so
      // the user can inspect and correct the flagged society fields.
      const fieldErrors = extractFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) setErrors((prev) => ({ ...prev, ...fieldErrors }));
      setFormError(extractApiError(err, "Something went wrong while submitting your registration. Please try again."));
      setStep(1);
    } finally {
      setLoading(false);
    }
  };

  // Closes the overlay when clicking the backdrop or close button without navigating.
  const handleOverlayClose = () => {
    close();
  };

  // Live preview total derived from the current wing configuration for display in
  // Step 1's summary hint and Step 2's primary submit button.
  const structurePreview = buildStructure();
  const computedTotal = structurePreview ? computeStructureTotal(structurePreview.wings, structurePreview.numberingMode).total : null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop overlay dismissing the modal on click */}
      <button aria-label="Close" onClick={handleOverlayClose} className="absolute inset-0 bg-black/40 backdrop-blur-sm" tabIndex={-1} />
      <div className="relative bg-white rounded-3xl shadow-apple-modal w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-black/[0.08]">
        {/* Modal header with dynamic step subtitle and close action */}
        <div className="flex items-center justify-between px-6 sm:px-7 py-4 border-b border-black/[0.06] shrink-0">
          <div>
            <h2 className="text-xl font-bold text-on-surface leading-none font-display">Create Society</h2>
            <p className="text-body-sm text-on-surface-variant mt-1">{step === 3 ? "All done" : isApartmentLike && step === 2 ? "Step 2 of 2 — Wings & Floors" : isApartmentLike ? "Step 1 of 2 — Society Details" : "Society Details"}</p>
          </div>
          <button onClick={handleOverlayClose} className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors active:scale-95"><span className="material-symbols-outlined text-[20px]">close</span></button>
        </div>

        {/* Scrollable modal body switching between Step 1, Step 2, and Step 3 views */}
        <div className="overflow-y-auto flex-1 px-6 sm:px-7 py-6" style={{ scrollbarGutter: "stable" }}>
          {step === 3 ? (
            /* Step 3: Registration submitted confirmation panel */
            <SuccessPanel result={result} onClose={() => { close(); navigate("/"); }} />
          ) : step === 2 ? (
            /* Step 2: Wing, floor, and numbering configuration */
            <div className="space-y-4">
              <StructureBuilder wings={wings} globalNumbering={globalNumbering} onChangeWings={setWings} setGlobalNumbering={setGlobalNumbering} />
              {formError && <div className="rounded-2xl border border-error-container bg-error-container/40 px-4 py-3"><p className="text-body-sm text-error">{formError}</p></div>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setStep(1)} className="flex-1 py-3 rounded-full border border-black/[0.1] font-semibold hover:bg-surface-container active:scale-[0.98] transition-all">Back</button>
                <button type="button" onClick={handleSubmit} disabled={loading} className="flex-1 bg-primary text-white font-semibold py-3 rounded-full hover:bg-primary-hover active:scale-[0.98] shadow-xs disabled:opacity-60 transition-all">{loading ? "Submitting..." : `Create ${computedTotal ? `(${computedTotal} units)` : ""}`}</button>
              </div>
              <p className="text-center text-xs text-on-surface-muted">Units will be auto-created as <code>A-G1, A-G2, A-101…</code> or <code>A-1, A-2…</code> based on numbering.</p>
            </div>
          ) : (
            /* Step 1: Core society details, billing duration, and contact info */
            <div>
              {formError && <div className="mb-4 rounded-2xl border border-error-container bg-error-container/40 px-4 py-3"><p className="text-body-sm text-error">{formError}</p></div>}
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">Society Information</p>
              <SocietyFormFields values={values} errors={errors} onChange={handleChange} disabled={loading} />
              {isApartmentLike && computedTotal !== null && <p className="mt-3 text-body-sm text-on-surface-variant">Wing preview: <b>{computedTotal} units</b> will be created. You can adjust in next step.</p>}
              <button type="button" onClick={handleNext} disabled={loading} className="mt-6 w-full bg-primary text-white font-semibold py-3.5 rounded-full hover:bg-primary-hover active:scale-[0.98] shadow-[0_2px_12px_rgba(0,105,72,0.22)] disabled:opacity-60 transition-all">{isApartmentLike ? "Next — Wings & Floors" : loading ? "Submitting..." : "Submit Registration"}</button>
              <p className="mt-3 text-center text-xs text-on-surface-muted">Will remain in review until approved by ResidentOne team.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
