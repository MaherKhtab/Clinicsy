import { Fragment, type CSSProperties } from "react";

/**
 * A line whose words rise into place one after another (home.css). With `wave`, a soft light then passes over them
 * every few seconds; the hero's pause button stops it. Whole words only, so Arabic letters stay joined.
 * CSS alone moves it: without JavaScript it still plays, and with reduced motion it is plain text.
 */
export function Words({ text, wave = false, from = 0 }: { text: string; wave?: boolean; from?: number }) {
  return text.split(/\s+/).map((word, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      <span className={wave ? "home-word home-word-tall" : "home-word"} style={{ "--w": i + from } as CSSProperties}>
        {wave ? <span className="home-wave">{word}</span> : word}
      </span>
    </Fragment>
  ));
}
