import { Button, type ButtonProps } from "./Button";

/** Outlined secondary button (or link when `href` is set). */
export function OutlineBtn(props: ButtonProps) {
  return <Button variant="outline" {...props} />;
}

export default OutlineBtn;
