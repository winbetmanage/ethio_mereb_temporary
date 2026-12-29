import { Button, type ButtonProps } from "./Button";

/** Primary emerald call-to-action button (or link when `href` is set). */
export function PrimaryBtn(props: ButtonProps) {
  return <Button variant="primary" {...props} />;
}

export default PrimaryBtn;
