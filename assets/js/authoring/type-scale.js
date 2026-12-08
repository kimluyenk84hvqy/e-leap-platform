/* E-LEAP shared reading-type scale for lesson slides (Studio, Presentation, Courses).
 * One source of truth for six content roles. Sizes are the approved projection sizes
 * at the reference slide width (a 16:9 slide in Presentation at 1920×1080), and scale
 * with the slide's own width through container units, so a slide keeps the same
 * proportions at 1920×1080, 1366×768 and in the Studio editor.
 * assets/css/eleap-type-scale.css implements these numbers; a test keeps them in step.
 */
export const TYPE_SCALE=Object.freeze({
 referenceSlideWidth:1896,
 minPx:12,
 maxFactor:1.4,
 roles:Object.freeze({
  instruction:Object.freeze({px:32,lineHeight:1.3}),
  question:Object.freeze({px:30,lineHeight:1.3}),
  passage:Object.freeze({px:29,lineHeight:1.55}),
  option:Object.freeze({px:30,lineHeight:1.35}),
  key:Object.freeze({px:30,lineHeight:1.3}),
  evidence:Object.freeze({px:29,lineHeight:1.45})
 })
});

/* CSS value for a role: clamp(min, share of slide width, ceiling). */
export function typeScaleValue(role){
 const r=TYPE_SCALE.roles[role];
 if(!r)throw Error('Unknown type role '+role);
 const cqw=+(r.px/TYPE_SCALE.referenceSlideWidth*100).toFixed(4);
 return `clamp(${TYPE_SCALE.minPx}px, ${cqw}cqw, ${Math.round(r.px*TYPE_SCALE.maxFactor)}px)`;
}

/* Size in px a role renders at on a slide of the given width. */
export function typeScalePx(role,slideWidth){
 const r=TYPE_SCALE.roles[role];
 const raw=r.px*slideWidth/TYPE_SCALE.referenceSlideWidth;
 return Math.min(Math.max(raw,TYPE_SCALE.minPx),Math.round(r.px*TYPE_SCALE.maxFactor));
}
