/**
 * The woven bag from public/images/logo.png redrawn as paths (same 500×500
 * coordinates), so its ribbons can be layered, animated and reused as artwork.
 */
export const RIBBONS = {
  greenBack: "M454 198C400 290 300 385 155 390C170 396 190 396 205 394C330 380 420 290 452 226Z",
  yellowBack: "M439 287C390 365 310 425 219 432C330 432 390 390 430 325Z",
  redBack: "M395 392C360 435 315 458 255 458C275 468 300 470 318 467C350 458 375 435 395 392Z",
  greenFront: "M76 160C150 270 270 365 420 355L418 363C290 400 160 320 79 196Z",
  yellowFront: "M85 250C140 340 220 415 341 414C320 421 300 422 285 421C210 415 150 380 102 317Z",
  redFront: "M116 354C160 420 210 465 315 467C240 485 195 475 160 430C140 405 128 385 116 354Z",
} as const;

export const HANDLES = {
  back: "M136 128C136 60 170 10 213 10C260 10 290 60 290 138",
  front: "M200 146C205 80 240 28 283 28C330 28 357 90 357 158",
  rimBack: "M76 130C90 120 450 145 453 164",
  rimFront: "M453 164C450 175 90 145 76 130",
} as const;

export const RIBBON_COLORS = {
  green: "#00a651",
  greenSoft: "#5cc88e",
  yellow: "#ffe600",
  yellowSoft: "#fff57a",
  red: "#ed1c24",
  redSoft: "#f8697a",
  gold: "#e0b43c",
} as const;
