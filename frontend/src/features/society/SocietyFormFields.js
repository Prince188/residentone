import { useState } from "react";
import FormField from "../../components/form/FormField";
import PhoneInput from "../../components/ui/PhoneInput";
import {
  uploadSocietyLogo,
  calculateSocietySubscriptionAmount,
  BILLING_DURATIONS,
  normalizeBillingCycle,
} from "../../lib/societies";
import { validateCouponCode } from "../../lib/coupons";
import { validateReferralCode } from "../../lib/referrals";
import { validateFreelancerCode } from "../../lib/freelancers";

export const SOCIETY_TYPE_OPTIONS = [
  { value: "apartment", label: "Apartment" },
  { value: "row_house", label: "Row House" },
  { value: "mixed", label: "Mixed" },
];

export const PLAN_OPTIONS = [
  {
    id: "standard",
    name: "ResidentOne All-in-One",
    rate: 6,
    popular: true,
    badge: "All Features Included",
    features: [
      "Gate & visitor passes",
      "Automated maintenance billing & dues",
      "Online UPI & card payment collection",
      "Resident directories & role hierarchy",
      "Complaints helpdesk & notice board",
      "Amenity booking & opinion polls",
    ],
  },
];

const inputClass =
  "w-full bg-white border border-outline-variant rounded-lg px-4 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-shadow disabled:opacity-60";

function SocietyFormFields({ values, errors, onChange, disabled = false }) {
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState(null);
  const set = (field) => (e) => onChange(field, e.target.value);

  const handleApplyPromo = async () => {
    const code = values.referralCode?.trim()?.toUpperCase();
    if (!code) return;
    setValidatingPromo(true);
    setPromoFeedback(null);
    try {
      const billingCycle = normalizeBillingCycle(values.subscriptionBilling);
      const orderAmount = calculateSocietySubscriptionAmount(
        Number(values.totalUnits) || 1,
        billingCycle
      ).totalBase;
      // 1. Check coupon first
      try {
        const res = await validateCouponCode({ code, orderAmount });
        if (res.data?.data?.valid) {
          const discount = res.data.data.discountAmount;
          setPromoFeedback({
            success: true,
            message: `Coupon "${code}" applied! ₹${discount} Discount will be deducted at checkout.`,
          });
          return;
        }
      } catch (couponErr) {
        // 2. Check freelancer partner code
        try {
          const flRes = await validateFreelancerCode({
            code,
            orderAmount,
            contactEmail: values.contactEmail,
            contactPhone: values.contactMobile,
          });
          if (flRes.data?.data?.valid) {
            const discount = flRes.data.data.discountValue;
            const partnerName = flRes.data.data.freelancer?.name;
            setPromoFeedback({
              success: true,
              message: `Freelancer code "${code}"${partnerName ? ` (${partnerName})` : ""} applied!${discount > 0 ? ` ₹${discount} discount will be deducted at checkout.` : ""}`,
            });
            return;
          }
        } catch (flErr) {
          if (flErr.response?.data?.error?.message?.includes("Self-referral")) {
            setPromoFeedback({
              success: false,
              message: flErr.response.data.error.message,
            });
            return;
          }
          // 3. Check resident referral code
          try {
            const refRes = await validateReferralCode(code);
            if (refRes.data?.data?.valid) {
              const discount = refRes.data.data.discountValue;
              setPromoFeedback({
                success: true,
                message: `Referral code "${code}" applied! ₹${discount} Discount will be deducted at checkout.`,
              });
              return;
            }
          } catch (refErr) {
            setPromoFeedback({
              success: false,
              message:
                couponErr.response?.data?.error?.message ||
                refErr.response?.data?.error?.message ||
                "Invalid or expired promo code.",
            });
          }
        }
      }
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleLogoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setLogoError("Please choose an image file (PNG, JPG, WEBP, etc.)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo file must be less than 5MB");
      return;
    }
    setLogoError("");
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      const base64Data = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await uploadSocietyLogo({ image: base64Data });
      if (res.data?.data?.url) {
        onChange("logoUrl", res.data.data.url);
      }
    } catch (err) {
      setLogoError(err?.response?.data?.error?.message || "Failed to upload logo");
    } finally {
      setUploadingLogo(false);
      try {
        e.target.value = "";
      } catch (_) {}
    }
  };

  const selectedBilling = normalizeBillingCycle(values.subscriptionBilling);
  const rawUnits = Number(values.totalUnits) || 0;
  const billingCalc = calculateSocietySubscriptionAmount(rawUnits, selectedBilling);
  const selectedDurationMeta = billingCalc.meta;

  return (
    <div className="space-y-stack-md">
      {/* Society Logo Upload */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-lowest">
        <div className="relative flex-shrink-0 w-20 h-20 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center overflow-hidden">
          {values.logoUrl ? (
            <img src={values.logoUrl} alt="Society Logo" className="w-full h-full object-contain p-1" />
          ) : (
            <span className="material-symbols-outlined text-outline text-[32px]">apartment</span>
          )}
          {uploadingLogo && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <span className="material-symbols-outlined text-white animate-spin text-[24px]">progress_activity</span>
            </div>
          )}
        </div>
        <div className="flex-1">
          <label className="block text-label-md font-medium text-on-surface">Society Logo (Optional)</label>
          <p className="text-body-sm text-on-surface-variant">Recommended: Square or horizontal transparent PNG/JPG. This logo will appear on all resident receipts.</p>
          {logoError && <p className="mt-1 text-label-sm text-error">{logoError}</p>}
          <div className="mt-2 flex items-center gap-2">
            <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline text-label-sm font-medium cursor-pointer hover:bg-surface-container-high transition-colors ${disabled || uploadingLogo ? "opacity-50 pointer-events-none" : ""}`}>
              <span className="material-symbols-outlined text-[18px]">upload</span>
              {values.logoUrl ? "Change Logo" : "Upload Logo"}
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} disabled={disabled || uploadingLogo} />
            </label>
            {values.logoUrl && (
              <button
                type="button"
                onClick={() => onChange("logoUrl", null)}
                disabled={disabled || uploadingLogo}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-label-sm text-error hover:bg-error-container/30 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
        <FormField
          id="societyName"
          label="Society Name"
          required
          error={errors.societyName}
        >
          <input
            id="societyName"
            type="text"
            className={inputClass}
            placeholder="Green Valley CHS"
            value={values.societyName}
            onChange={set("societyName")}
            disabled={disabled}
            maxLength={200}
          />
        </FormField>
        <FormField
          id="societyType"
          label="Society Type"
          required
          error={errors.societyType}
        >
          <select
            id="societyType"
            className={inputClass}
            value={values.societyType}
            onChange={set("societyType")}
            disabled={disabled}
          >
            {SOCIETY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField id="address" label="Address" required error={errors.address}>
        <input
          id="address"
          type="text"
          className={inputClass}
          placeholder="12 Green Valley Road"
          value={values.address}
          onChange={set("address")}
          disabled={disabled}
          maxLength={300}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-stack-md">
        <FormField id="city" label="City" required error={errors.city}>
          <input
            id="city"
            type="text"
            className={inputClass}
            placeholder="Pune"
            value={values.city}
            onChange={set("city")}
            disabled={disabled}
            maxLength={100}
          />
        </FormField>
        <FormField id="state" label="State" required error={errors.state}>
          <input
            id="state"
            type="text"
            className={inputClass}
            placeholder="Maharashtra"
            value={values.state}
            onChange={set("state")}
            disabled={disabled}
            maxLength={100}
          />
        </FormField>
        <FormField
          id="pincode"
          label="Pincode"
          required
          error={errors.pincode}
          hint="6-digit code"
        >
          <input
            id="pincode"
            type="text"
            inputMode="numeric"
            className={inputClass}
            placeholder="411001"
            value={values.pincode}
            onChange={(e) =>
              set("pincode")({
                target: { value: e.target.value.replace(/[^\d]/g, "").slice(0, 6) },
              })
            }
            disabled={disabled}
          />
        </FormField>
      </div>

      {values.societyType !== "apartment" ? (
        <FormField
          id="totalUnits"
          label="Number of Units"
          required
          error={errors.totalUnits}
          hint="Total houses/units (subscription pricing is based on total units)"
        >
          <input
            id="totalUnits"
            type="number"
            min="1"
            step="1"
            className={inputClass}
            placeholder="120"
            value={values.totalUnits}
            onChange={set("totalUnits")}
            disabled={disabled}
          />
        </FormField>
      ) : (
        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/50 flex items-center gap-2.5">
          <span className="material-symbols-outlined text-primary text-[22px] shrink-0">domain</span>
          <p className="text-body-xs text-on-surface-variant">
            <strong className="text-on-surface">Apartment Units:</strong> Total unit count and flat numbers will be automatically calculated in Step 2 based on your Wings &amp; Floors structure.
          </p>
        </div>
      )}

      {/* Subscription Plan Selection */}
      <div className="pt-2 border-t border-outline-variant/30 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-primary">
              Choose Subscription Duration
            </p>
            <p className="text-body-xs text-on-surface-variant">
              ResidentOne All-in-One: ₹6/unit/month · Select 6, 12, 24, or 36 months (get 4 months extra free on 36 months!)
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full shrink-0">
            <span className="material-symbols-outlined text-[14px]">verified</span>
            All Features Unlocked
          </span>
        </div>

        {/* Duration Dropdown */}
        <div>
          <label
            htmlFor="subscriptionBilling"
            className="block text-label-sm font-semibold text-on-surface mb-1.5"
          >
            Subscription Duration
          </label>
          <select
            id="subscriptionBilling"
            className={`${inputClass} font-semibold cursor-pointer`}
            value={selectedBilling}
            onChange={(e) => onChange("subscriptionBilling", e.target.value)}
            disabled={disabled}
          >
            {BILLING_DURATIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.extraMonths > 0
                  ? `${d.fullName} — +${d.extraMonths} Months Extra Offer (${d.totalMonths} Mos Total)`
                  : d.fullName}
              </option>
            ))}
          </select>
        </div>

        {/* Single Dynamic Card Reflecting Selected Duration */}
        <div
          className={`relative rounded-xl p-4 border-2 transition-all ${
            billingCalc.extraMonths > 0
              ? "border-emerald-600 bg-emerald-50/60 shadow-sm ring-1 ring-emerald-500/20"
              : "border-primary bg-primary/5 shadow-sm"
          }`}
        >
          {selectedDurationMeta?.badge && (
            <span
              className={`absolute -top-2.5 right-3 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs ${
                billingCalc.extraMonths > 0 ? "bg-emerald-600" : "bg-primary"
              }`}
            >
              {selectedDurationMeta.badge}
            </span>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-body-md text-primary">
                  {selectedDurationMeta?.fullName}
                </span>
                {billingCalc.extraMonths > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide">
                    <span className="material-symbols-outlined text-[12px]">redeem</span>
                    +{billingCalc.extraMonths} Months Free
                  </span>
                )}
              </div>
              <p className="text-[12px] text-on-surface-variant mt-1">
                {rawUnits > 0
                  ? `${rawUnits} units × ₹${billingCalc.ratePerUnitPeriod}/unit`
                  : `₹${billingCalc.ratePerUnitPeriod}/unit`}{" "}
                (₹{billingCalc.ratePerUnitMonth}/unit/mo)
                {billingCalc.extraMonths > 0 &&
                  ` · ${billingCalc.totalMonths} months total validity`}
              </p>
            </div>
            <div className="sm:text-right">
              <div className="flex items-baseline sm:justify-end gap-1">
                <span className="text-title-lg font-black text-primary">
                  ₹{billingCalc.totalBase.toLocaleString("en-IN")}
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  / {billingCalc.months} mos
                </span>
              </div>
              {billingCalc.extraMonths > 0 && (
                <p className="text-[11px] font-bold text-emerald-700">
                  Validity: {billingCalc.totalMonths} Months
                </p>
              )}
            </div>
          </div>

          {billingCalc.extraMonths > 0 && (
            <div className="mt-3 rounded-lg bg-emerald-100/80 border border-emerald-300 px-3 py-2 flex items-center gap-2 text-[12px] font-semibold text-emerald-900">
              <span className="material-symbols-outlined text-emerald-700 text-[18px] shrink-0">
                celebration
              </span>
              <span>
                36 Months Special Offer: Pay for 36 months and get <strong>4 months extra free</strong> ({billingCalc.totalMonths} months total validity)!
              </span>
            </div>
          )}
        </div>

        {/* Live calculated cost preview */}
        {rawUnits > 0 && (
          <div className="mt-3 p-3 rounded-xl bg-surface-container-high border border-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                calculate
              </span>
              <span className="text-body-xs text-on-surface">
                <strong>{rawUnits} units</strong> × ₹{billingCalc.ratePerUnitPeriod}/unit (₹{billingCalc.ratePerUnitMonth}/unit/month)
              </span>
            </div>
            <div className="text-right">
              <span className="text-body-sm font-bold text-primary">
                Payable: ₹{billingCalc.totalBase.toLocaleString("en-IN")}
              </span>
              <span className="text-[11px] text-on-surface-variant ml-1 font-medium">
                ({billingCalc.extraMonths > 0
                  ? `${billingCalc.months} + ${billingCalc.extraMonths} Free = ${billingCalc.totalMonths} Months`
                  : selectedDurationMeta?.name})
              </span>
            </div>
          </div>
        )}

        {/* Pay After Approval Trust Banner */}
        <div className="mt-3 p-3 rounded-xl bg-blue-50/80 border border-blue-200/80 flex items-start gap-2.5">
          <span className="material-symbols-outlined text-blue-700 text-[20px] shrink-0 mt-0.5">
            verified_user
          </span>
          <div className="text-body-xs text-blue-900 leading-relaxed">
            <p className="font-bold text-blue-950">
              Pay after approval through dashboard — No payment required today
            </p>
            <p className="mt-0.5 text-blue-800">
              Your society registration will be reviewed by ResidentOne Super Admins. Once approved, you can complete payment or activate your subscription right inside your Society Admin Dashboard.
            </p>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-outline-variant/30">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-outline">
          Contact Person
        </p>
      </div>

      <FormField
        id="contactName"
        label="Full Name"
        required
        error={errors.contactName}
      >
        <input
          id="contactName"
          type="text"
          className={inputClass}
          placeholder="Priya Deshmukh"
          value={values.contactName}
          onChange={set("contactName")}
          disabled={disabled}
          maxLength={100}
        />
      </FormField>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
        <FormField
          id="contactMobile"
          label="Mobile Number"
          required
          error={errors.contactMobile}
        >
          <PhoneInput
            id="contactMobile"
            value={values.contactMobile}
            onChange={(e) => onChange("contactMobile", e.target.value)}
            placeholder="Enter mobile number"
            disabled={disabled}
            showDigitCounter={true}
          />
        </FormField>
        <FormField
          id="contactEmail"
          label="Email"
          required
          error={errors.contactEmail}
        >
          <input
            id="contactEmail"
            type="email"
            className={inputClass}
            placeholder="Enter email address"
            value={values.contactEmail}
            onChange={set("contactEmail")}
            disabled={disabled}
          />
        </FormField>
      </div>

      {/* Referral or Promo Code */}
      <div className="pt-2">
        <FormField
          id="referralCode"
          label="Referral Code or Coupon Code (Optional)"
          hint="Have a referral code from a friend or coupon code? Enter it to get discount on registration."
          error={errors.referralCode}
        >
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                id="referralCode"
                type="text"
                className={`${inputClass} font-mono font-bold uppercase tracking-wider pl-9`}
                placeholder="e.g. REF-A8X92K or NAV26"
                value={values.referralCode || ""}
                onChange={(e) => {
                  onChange("referralCode", e.target.value.toUpperCase());
                  setPromoFeedback(null);
                }}
                disabled={disabled}
              />
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-outline text-[18px]">
                local_offer
              </span>
            </div>
            <button
              type="button"
              disabled={disabled || !values.referralCode?.trim() || validatingPromo}
              onClick={handleApplyPromo}
              className="px-4 py-2 rounded-lg bg-surface-container-high border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container hover:text-primary transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              {validatingPromo ? "Checking..." : "Apply Code"}
            </button>
          </div>

          {promoFeedback && (
            <div
              className={`mt-2 p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                promoFeedback.success
                  ? "bg-emerald-500/10 text-emerald-800 border border-emerald-500/30"
                  : "bg-error-container/30 text-error border border-error-container"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {promoFeedback.success ? "check_circle" : "error"}
              </span>
              <span>{promoFeedback.message}</span>
            </div>
          )}
        </FormField>
      </div>
    </div>
  );
}

export function validateSocietyForm(values) {
  const errors = {};
  if (!values.societyName?.trim()) errors.societyName = "Society name is required";
  if (!values.address?.trim()) errors.address = "Address is required";
  if (!values.city?.trim()) errors.city = "City is required";
  if (!values.state?.trim()) errors.state = "State is required";
  if (!/^\d{6}$/.test(values.pincode))
    errors.pincode = "Enter a valid 6-digit pincode";

  // Only validate manual totalUnits if not apartment (Apartments auto-compute units from wings in Step 2)
  if (values.societyType !== "apartment") {
    const units = Number(values.totalUnits);
    if (!values.totalUnits || Number.isNaN(units) || !Number.isInteger(units) || units < 1)
      errors.totalUnits = "Enter a valid number of units (min 1)";
    else if (units > 100000) errors.totalUnits = "Number of units cannot exceed 100000";
  }

  if (!values.contactName?.trim()) errors.contactName = "Contact person name is required";
  if (!/^[+\d][\d\s-]{6,14}$/.test(values.contactMobile?.trim() || ""))
    errors.contactMobile = "Enter a valid mobile number";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail?.trim() || ""))
    errors.contactEmail = "Enter a valid email address";
  return errors;
}

export function toApiPayload(values) {
  const units = Number(values.totalUnits);
  const payload = {
    societyName: values.societyName.trim(),
    societyType: values.societyType,
    address: values.address.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    pincode: values.pincode,
    subscriptionPlan: values.subscriptionPlan || "standard",
    subscriptionBilling: values.subscriptionBilling || "yearly",
    contactName: values.contactName.trim(),
    contactMobile: values.contactMobile.trim(),
    contactEmail: values.contactEmail.trim().toLowerCase(),
    logoUrl: values.logoUrl || null,
    promoCode: values.referralCode?.trim() ? values.referralCode.trim() : undefined,
    referralCode: values.referralCode?.trim() ? values.referralCode.trim() : undefined,
    couponCode: values.referralCode?.trim() ? values.referralCode.trim() : undefined,
  };

  if (values.societyType !== "apartment" && !Number.isNaN(units) && units > 0) {
    payload.totalUnits = units;
  }

  return payload;
}

export const EMPTY_SOCIETY_FORM = {
  societyName: "",
  societyType: "apartment",
  address: "",
  city: "",
  state: "",
  pincode: "",
  totalUnits: "",
  subscriptionPlan: "standard",
  subscriptionBilling: "yearly",
  contactName: "",
  contactMobile: "",
  contactEmail: "",
  logoUrl: null,
  referralCode: "",
};

export default SocietyFormFields;
