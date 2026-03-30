import { PongText } from "../PongText";

export function SidebarPongLabel({
  className,
  font,
  lineHeight,
  minHeight,
  text,
}: {
  className?: string;
  font: string;
  lineHeight: number;
  minHeight: number;
  text: string;
}) {
  return (
    <PongText
      className={className}
      font={font}
      lineHeight={lineHeight}
      minHeight={minHeight}
      text={text}
    />
  );
}
