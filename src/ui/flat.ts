import type { Content } from "../content.config";

/** For browsers without WebGL: the same photos, question and letter as a simple page. Never a blank screen. */
export function flatVersion(content: Content, letter: () => void): void {
  const root = document.createElement("main");
  root.className = "flat";
  const h = document.createElement("h1");
  h.textContent = content.title;
  root.append(h);
  for (const photo of content.photos) {
    const fig = document.createElement("figure");
    const img = new Image(photo.width, photo.height);
    img.loading = "lazy";
    img.src = photo.srcSmall;
    img.alt = photo.caption;
    img.onerror = () => fig.remove();
    fig.append(img);
    if (photo.caption) fig.append(Object.assign(document.createElement("figcaption"), { textContent: photo.caption }));
    root.append(fig);
  }
  const q = content.question;
  const box = document.createElement("section");
  const line = document.createElement("h2");
  line.textContent = q.steps[0];
  const yes = document.createElement("button");
  yes.type = "button";
  yes.className = "yes";
  yes.textContent = q.yes;
  const no = document.createElement("button");
  no.type = "button";
  no.className = "no";
  no.textContent = q.no;
  let step = 0;
  no.onclick = () => {
    if (++step >= q.steps.length) return no.remove();
    line.textContent = q.steps[step];
    yes.style.fontSize = `${20 + step * 7}px`;
    no.style.fontSize = `${20 - step * 2}px`;
  };
  yes.onclick = () => {
    line.textContent = q.loveTitle;
    no.remove();
    yes.textContent = q.next;
    yes.onclick = letter;
  };
  box.append(line, yes, no);
  root.append(box);
  document.body.append(root);
}
