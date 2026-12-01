"use client";
import HubNav from "../HubNav";
import { I } from "../icons";

/* Marca (criação de identidade, do briefing ao manual) e Peças (carrossel e estático com o kit da marca). */
const items = [
  { href: "/design", label: "Visão geral", Icon: I.grid },
  { href: "/design/briefings", label: "Briefings", Icon: I.pen, group: "01 · Marca" },
  { href: "/design/marcas", label: "Criação de marca", Icon: I.shapes },
  { href: "/design/pecas", label: "Carrosséis e peças", Icon: I.cards, group: "02 · Peças" },
  { href: "/design/paginas", label: "Páginas e sites", Icon: I.board, group: "03 · Páginas" },
  { href: "/design/seo", label: "Busca e SEO", Icon: I.search },
  { href: "/design/mockups", label: "Mockups fotográficos", Icon: I.camera, group: "04 · Biblioteca" },
];

export default function DesignNav() {
  return <HubNav title="Design" desc="Marca, peças, páginas e sites" root="/design" items={items} />;
}
