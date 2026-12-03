import { createFileRoute } from "@tanstack/react-router";
import { CodeGenPage } from "@/components/export/codegen";

export const Route = createFileRoute("/codegen")({
  head: () => ({
    meta: [
      { title: "Code Generation — DataIQ Pro" },
      {
        name: "description",
        content: "Generate and validate production-ready analysis code for your dataset and selected workflow.",
      },
      { property: "og:title", content: "Code Generation — DataIQ Pro" },
      {
        property: "og:description",
        content: "Generate and validate production-ready analysis code for your dataset and selected workflow.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CodeGenPage,
});
