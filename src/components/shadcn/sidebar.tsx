"use client";

/**
 * shadcn/ui sidebar for Tailwind 3, on Ethiomereb's deep green. Desktop (lg+)
 * collapses to an icon rail and remembers it in a cookie; smaller screens open
 * the same content in a sheet. Ctrl/Cmd+B toggles it.
 */
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { IconLayoutSidebar } from "@tabler/icons-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/shadcn/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/shadcn/tooltip";
import { SIDEBAR_COOKIE } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

const DESKTOP_QUERY = "(min-width: 1024px)";

interface SidebarContextValue {
  open: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  toggleSidebar: () => void;
}

const SidebarContext = React.createContext<SidebarContextValue | null>(null);

function useSidebar(): SidebarContextValue {
  const context = React.useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used within a SidebarProvider.");
  return context;
}

function SidebarProvider({
  defaultOpen = true,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { defaultOpen?: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [openMobile, setOpenMobile] = React.useState(false);

  const toggleSidebar = React.useCallback(() => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      const next = !open;
      setOpen(next);
      document.cookie = `${SIDEBAR_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    } else {
      setOpenMobile((value) => !value);
    }
  }, [open]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Browser autofill sends a keydown without a key.
      if (event.key?.toLowerCase() === "b" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);

  // Close the sheet if the window grows to desktop size while it is open.
  React.useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => query.matches && setOpenMobile(false);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const value = React.useMemo(
    () => ({ open, openMobile, setOpenMobile, toggleSidebar }),
    [open, openMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={value}>
      <TooltipProvider delayDuration={0}>
        <div className={cn("flex min-h-screen w-full bg-surface", className)} {...props}>
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  );
}

function Sidebar({ children, label }: { children: React.ReactNode; label: string }) {
  const { open, openMobile, setOpenMobile } = useSidebar();
  return (
    <>
      <div
        data-state={open ? "expanded" : "collapsed"}
        className="group/sidebar sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-forest text-white transition-[width] duration-200 data-[state=collapsed]:w-[4.5rem] motion-reduce:transition-none lg:flex"
      >
        {children}
      </div>
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent className="flex w-72 max-w-[85vw] flex-col bg-forest text-white">
          <SheetTitle className="sr-only">{label}</SheetTitle>
          <SheetDescription className="sr-only">Links to every section</SheetDescription>
          {children}
        </SheetContent>
      </Sheet>
    </>
  );
}

function SidebarTrigger({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();
  return (
    <button
      type="button"
      onClick={toggleSidebar}
      title="Toggle sidebar (Ctrl+B)"
      className={cn(
        "focus-ring inline-flex size-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-muted hover:text-ink",
        className,
      )}
      {...props}
    >
      <IconLayoutSidebar className="size-5" aria-hidden="true" />
      <span className="sr-only">Toggle sidebar</span>
    </button>
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex min-w-0 flex-1 flex-col", className)} {...props} />;
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex h-16 shrink-0 items-center px-4", className)} {...props} />;
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("scrollbar-none flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overflow-x-hidden px-3 py-4", className)}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("shrink-0 border-t border-white/10 p-3", className)} {...props} />;
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col", className)} {...props} />;
}

function SidebarGroupLabel({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "mb-1 truncate px-3 text-[13px] font-medium text-white/60 group-data-[state=collapsed]/sidebar:sr-only",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul className={cn("flex flex-col gap-0.5", className)} {...props} />;
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li className={cn("relative", className)} {...props} />;
}

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean; isActive?: boolean; tooltip: string }) {
  const { open, openMobile } = useSidebar();
  const Comp = asChild ? Slot : "button";
  const button = (
    <Comp
      data-active={isActive}
      className={cn(
        "flex h-11 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-xl px-3 text-left text-[15px] font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun data-[active=true]:bg-sun data-[active=true]:font-semibold data-[active=true]:text-forest [&>svg]:size-5 [&>svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
  if (open || openMobile) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

/** Count shown at the end of an item; a dot on the icon when collapsed. */
function SidebarMenuBadge({ className, children, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-danger px-1.5 text-[13px] font-bold tabular-nums text-white group-data-[state=collapsed]/sidebar:absolute group-data-[state=collapsed]/sidebar:right-2 group-data-[state=collapsed]/sidebar:top-2 group-data-[state=collapsed]/sidebar:size-2.5 group-data-[state=collapsed]/sidebar:min-w-0 group-data-[state=collapsed]/sidebar:p-0 group-data-[state=collapsed]/sidebar:text-[0px]",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
};
