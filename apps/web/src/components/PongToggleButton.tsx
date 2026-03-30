import { Gamepad2Icon } from "lucide-react";
import { type ComponentProps } from "react";
import { cn } from "~/lib/utils";
import { Toggle } from "./ui/toggle";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";

const PONG_TOGGLE_LABEL = "TCIB";
const PONG_TOGGLE_TOOLTIP = "This code is boring.";

export function PongToggleButton({
  className,
  pressed,
  onPressedChange,
  size = "sm",
  tooltipSide = "top",
}: {
  className?: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  size?: ComponentProps<typeof Toggle>["size"];
  tooltipSide?: ComponentProps<typeof TooltipPopup>["side"];
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            aria-label={`${pressed ? "Disable" : "Enable"} ${PONG_TOGGLE_TOOLTIP}`}
            className={cn("gap-1.5 px-2.5", className)}
            onPressedChange={onPressedChange}
            pressed={pressed}
            size={size}
            variant="outline"
          >
            <Gamepad2Icon className="size-3.5" />
            <span className="text-[10px] font-semibold leading-none tracking-[0.14em]">
              {PONG_TOGGLE_LABEL}
            </span>
          </Toggle>
        }
      />
      <TooltipPopup side={tooltipSide}>{PONG_TOGGLE_TOOLTIP}</TooltipPopup>
    </Tooltip>
  );
}
