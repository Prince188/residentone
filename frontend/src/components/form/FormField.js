/**
 * Standardized form field wrapper providing a linked `<label>`, required asterisk,
 * slotted control, and mutually exclusive helper hint or validation error message.
 *
 * Variants: None.
 * Consumers: `AssignHouseModal`, `HouseDetailPage`, `HouseInvitePage`, `CreateNoticePage`,
 * `SocietyFormFields`.
 *
 * @param {object} props
 * @param {string} props.id - Passed to `<label htmlFor>` to associate the label with the wrapped input.
 * @param {string} props.label - Human-readable field label.
 * @param {string} [props.error] - Validation error message; when truthy, replaces `hint`.
 * @param {boolean} [props.required=false] - Appends a red asterisk indicator beside the label.
 * @param {string} [props.hint] - Helper text shown beneath the control when no error is present.
 * @param {import("react").ReactNode} props.children - Form control element(s) rendered between label and message.
 */
export default function FormField({
  id,
  label,
  error,
  required = false,
  hint,
  children,
}) {
  return (
    <div>
      {/* Field label with optional required indicator */}
      <label
        htmlFor={id}
        className="block font-label-sm text-label-sm text-on-surface-variant mb-unit"
      >
        {label}
        {required && <span className="text-error"> *</span>}
      </label>
      {children}
      {/* Show helper hint only when there is no active validation error */}
      {hint && !error && (
        <p className="mt-1 text-label-sm text-outline">{hint}</p>
      )}
      {error && <p className="mt-1 text-label-sm text-error">{error}</p>}
    </div>
  );
}
