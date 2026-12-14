import { Fragment } from "react";

const turn = (angle: number) => {
  const a = (angle * Math.PI) / 180,
    x = Math.cos(a) * 7,
    y = Math.sin(a) * 7;
  return `M${(8 - x).toFixed(1)} ${(8 + y).toFixed(1)}L${(8 + x).toFixed(1)} ${(8 - y).toFixed(1)}`;
};
/** Short lines at the real angles of the light, in their colors. */
export function Mark({ angles }: { angles: number[] }) {
  return (
    <svg className="mark" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      {angles.map((a) => (
        <path key={a} d={turn(a)} stroke={`var(--angle-${a})`} />
      ))}
    </svg>
  );
}
/** A filter drawn as its two angles. Screen readers get the plain sign. */
export function Sign({ sign }: { sign: string }) {
  return (
    <>
      <span className="sr-only">{sign}</span>
      <Mark angles={sign === "+" ? [0, 90] : [45, 135]} />
    </>
  );
}

const KEY = /(\bEve\b|[+×](?= filter)|(?<=used )[+×]|\b(?:0|45|90|135)°)/;
/** A sentence with Eve, filters and angles marked. It still reads as plain text. */
export function Words({ children }: { children: string }) {
  return children.split(KEY).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    if (part === "Eve")
      return (
        <span key={i} className="signal">
          Eve
        </span>
      );
    if (part.endsWith("°"))
      return (
        <span key={i} className="angle">
          {part}
          <Mark angles={[parseInt(part)]} />
        </span>
      );
    return <Sign key={i} sign={part} />;
  });
}
/** One sentence under the scene. Each new one rises into place. */
export function Caption({
  children,
  live,
  alarm = false,
}: {
  children: string;
  live?: "polite";
  alarm?: boolean;
}) {
  return (
    <p className={"caption" + (alarm ? " alarm" : "")} aria-live={live}>
      <span key={children} className="rise">
        <Words>{children}</Words>
      </span>
    </p>
  );
}
