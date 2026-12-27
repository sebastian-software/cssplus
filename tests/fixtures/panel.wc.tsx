import reset from "@effective/cssplus/reset.css?inline";
import panel from "./panel.css?inline";

export const options = { styles: [reset, panel] };

export function Panel() {
  return (
    <article>
      <h2>Title</h2>
      <p>Body</p>
      <slot />
    </article>
  );
}
