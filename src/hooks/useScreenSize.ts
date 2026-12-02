import { useEffect, useState } from "react";

/** The room a board may use: the width of the page's <main> (inside its padding) and the window height. */
const measure = () => {
  const main = document.getElementById("main");
  let width = window.innerWidth;
  if (main) {
    const style = getComputedStyle(main);
    width =
      main.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
  }
  return { width, height: window.innerHeight - 100 };
};

export const useScreenSize = () => {
  const [screenSize, setScreenSize] = useState({ width: 500, height: 500 });

  useEffect(() => {
    const update = () => setScreenSize(measure());
    update();
    const main = document.getElementById("main");
    const observer = main ? new ResizeObserver(update) : null;
    if (main) observer?.observe(main);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return screenSize;
};
