/* 图鉴和练眼力用的真实显微照片。全部来自 Wikimedia Commons，按原许可协议使用，经过裁切。 */
(function () {
  const LIC = {
    "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
    "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
    "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 3.0 de": "https://creativecommons.org/licenses/by-sa/3.0/de/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/"
  };
  const SRC = {
    picturepestDiatom: { file: "Diatomee - 400x (9001066890).jpg", by: "Picturepest", lic: "CC BY 2.0" },
    rotiferDiatoms: { file: "Rotifer and diatoms.jpg", by: "Dhj54", lic: "CC BY-SA 4.0" },
    spirogyra: { file: "The freshwater alga Spirogyra.jpg", by: "Wiedehopf20", lic: "CC BY-SA 4.0" },
    anabaena: { file: "CSIRO ScienceImage 6737 Anabaena chain.jpg", by: "CSIRO", lic: "CC BY 3.0" },
    euglena: { file: "Euglena - 400x (8999902391).jpg", by: "Picturepest", lic: "CC BY 2.0" },
    paramecium: { file: "Paramecium.jpg", by: "Barfooz", lic: "CC BY-SA 3.0" },
    vorticella: { file: "Mikrofoto.de-Glockentierchen-1.jpg", by: "Frank Fox", lic: "CC BY-SA 3.0 de" },
    amoeba: { file: "Amoeba proteus with many pseudopodia.jpg", by: "SmallRex", lic: "CC BY-SA 4.0" },
    bubbles: { file: "Micrograph of air bubbles suspended within a sample of human saliva.jpg", by: "Aleph R", lic: "CC BY 4.0" }
  };
  for (const k in SRC) {
    SRC[k].page = "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(SRC[k].file.replace(/ /g, "_"));
    SRC[k].licUrl = LIC[SRC[k].lic];
  }
  /* 图鉴卡片 */
  const CARD = {
    diatom: { src: "assets/photos/diatom.jpg", alt: "上：一个船形的硅藻，壳上有一排排细纹。下：池塘水样里黄褐色、细长的棒形硅藻和碎屑。", note: "上：一个硅藻，壳上的细纹看得很清楚。下：池塘水样里黄色细长的棒形硅藻，周围黑色的是碎屑。", from: ["picturepestDiatom", "rotiferDiatoms"] },
    green: { src: "assets/photos/green.jpg", alt: "几条绿色的丝，里面的绿色带子绕成螺旋。", note: "照片是水绵，一种连成丝的绿藻，丝里的绿色带子绕成螺旋。", from: ["spirogyra"] },
    nonliving: { src: "assets/photos/nonliving.jpg", alt: "很多大小不一的圆形气泡，边缘发黑，中间亮。", note: "照片里全是气泡：边上一圈深色，中间亮。", from: ["bubbles"] },
    ciliate: { src: "assets/photos/ciliate.jpg", alt: "一只椭圆形、透明的草履虫，边上有一圈细毛。", note: "照片是草履虫。边上那一圈细细的短毛，就是纤毛。", from: ["paramecium"] },
    vorticella: { src: "assets/photos/vorticella.jpg", alt: "一只钟形的钟虫，下面一根长柄连到右下角的碎屑上。", note: "照片里钟虫的柄是伸开的，一直连到右下角的碎屑上。", from: ["vorticella"] },
    rotifer: { src: "assets/photos/rotifer.jpg", alt: "中间一只长条形、半透明的轮虫，周围有黄色细长的硅藻和碎屑。", note: "照片中间是一只轮虫，身体里能看到黄褐色的一团。周围黄色细长的是硅藻。", from: ["rotiferDiatoms"] },
    cyano: { src: "assets/photos/cyano.jpg", alt: "很多弯弯曲曲、像一串串珠子的丝。", note: "照片是鱼腥藻，一种蓝藻，一串串像珠子。", from: ["anabaena"] },
    euglena: { src: "assets/photos/euglena.jpg", alt: "两个绿色、纺锤形的裸藻。", note: "照片里两个都是裸藻。前端的红点很小，不一定每次都看得清。", from: ["euglena"] },
    amoeba: { src: "assets/photos/amoeba.jpg", alt: "一只灰白色、伸出很多突起的变形虫。", note: "照片里它正伸出好几只“脚”，叫伪足。", from: ["amoeba"] }
  };
  /* 练眼力的 6 个小视野 */
  const GAME = {
    g1: { src: "assets/photos/g-diatom.jpg", from: "picturepestDiatom" },
    g2: { src: "assets/photos/g-bubble1.jpg", from: "bubbles" },
    g3: { src: "assets/photos/g-debris.jpg", from: "rotiferDiatoms" },
    g4: { src: "assets/photos/g-ciliate.jpg", from: "paramecium" },
    g5: { src: "assets/photos/g-bubble2.jpg", from: "bubbles" },
    g6: { src: "assets/photos/g-euglena.jpg", from: "euglena" }
  };
  function creditLine(keys) {
    return keys.map((k) => { const s = SRC[k]; return `<a href="${s.page}" target="_blank" rel="noopener">${s.by}</a> · <a href="${s.licUrl}" target="_blank" rel="noopener">${s.lic}</a>`; }).join("；");
  }
  function creditsList() {
    return Object.values(SRC).map((s) => `<li><a href="${s.page}" target="_blank" rel="noopener">${s.file}</a>，作者 ${s.by}，<a href="${s.licUrl}" target="_blank" rel="noopener">${s.lic}</a></li>`).join("");
  }
  window.Photos = { SRC, CARD, GAME, creditLine, creditsList };
})();
