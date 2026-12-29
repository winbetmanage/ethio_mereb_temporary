import { IconLock, IconPlus } from "@tabler/icons-react";
import { Button, type ButtonProps } from "@/components/ui/Button";

/** Link to the product form, or a locked button until the store is approved. */
export function AddProductButton({
  approved,
  label = "Add product",
  size = "md",
}: {
  approved: boolean;
  label?: string;
  size?: ButtonProps["size"];
}) {
  if (!approved) {
    return (
      <Button type="button" size={size} disabled title="Opens after an admin approves your store">
        <IconLock className="size-4" aria-hidden="true" />
        {label}
      </Button>
    );
  }
  return (
    <Button href="/seller-dashboard/products/new" size={size}>
      <IconPlus className="size-4" aria-hidden="true" />
      {label}
    </Button>
  );
}
