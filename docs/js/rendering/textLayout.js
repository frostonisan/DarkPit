export function adjustFontSize(element, minFontSize = 6) {
  let fontSize = parseFloat(getComputedStyle(element).fontSize);

  while (element.scrollWidth > element.clientWidth && fontSize > minFontSize) {
    fontSize -= 0.5;
    element.style.fontSize = fontSize + "px";
  }
}

export function goldTitle(text, tag = "p", opts = {}) {
  const {
    containerClass = "entity-stats-title statistiques",
    titleClass = "title",
    lineClass = "separation-line golden",
  } = opts;

  const container = document.createElement("div");
  container.className = containerClass;

  const lineTop = document.createElement("div");
  lineTop.className = lineClass;

  const titleEl = document.createElement(tag);
  titleEl.className = titleClass;
  titleEl.textContent = text;

  const lineBottom = document.createElement("div");
  lineBottom.className = lineClass;

  container.appendChild(lineTop);
  container.appendChild(titleEl);
  container.appendChild(lineBottom);

  return container;
}

export function toRoman(n) {
  n = Math.max(1, Math.floor(n || 0));
  const map = [
    [1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],
    [100,'C'],[90,'XC'],[50,'L'],[40,'XL'],
    [10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']
  ];
  let res = '';
  for (const [val, sym] of map) {
    while (n >= val) { res += sym; n -= val; }
  }
  return res;
}
