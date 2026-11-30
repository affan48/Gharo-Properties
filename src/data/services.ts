import type { Service } from "./types";

export const services: Service[] = [
  {
    number: "01",
    slug: "land-sales-transactions",
    title: "Land Sales & Transactions",
    short: "Supporting informed land acquisitions and property transactions.",
    description:
      "From first enquiry to final handover, we structure each acquisition around location research, clear terms and a documented process.",
    points: ["Acquisition advisory", "Site assessment visits", "Negotiation support", "Transaction coordination"],
    image: "/images/aerial/gharo.webp",
  },
  {
    number: "02",
    slug: "land-marketing-sales",
    title: "Land Marketing & Sales",
    short: "Strategic property positioning and targeted buyer engagement.",
    description:
      "We position land for the right audience — presenting location, access and context with clarity rather than noise.",
    points: ["Property positioning", "Buyer qualification", "Listing presentation", "Enquiry management"],
    image: "/images/aerial/fields.webp",
  },
  {
    number: "03",
    slug: "documentation-transfer",
    title: "Documentation & Transfer Assistance",
    short: "Guidance throughout documentation, verification and transfer processes.",
    description:
      "We help you understand the documents involved and coordinate with the relevant offices and licensed professionals at each step.",
    points: ["Document checklists", "Record verification guidance", "Transfer coordination", "Referral to legal counsel"],
    image: "/images/aerial/thatta.webp",
  },
  {
    number: "04",
    slug: "industrial-commercial-solutions",
    title: "Industrial & Commercial Land Solutions",
    short: "Identifying locations aligned with business and industrial requirements.",
    description:
      "We match operational requirements — access, frontage, utilities, workforce and logistics — to land along the corridor.",
    points: ["Requirement briefs", "Shortlisting & site tours", "Logistics context", "Lease or purchase options"],
    image: "/images/aerial/port-qasim.webp",
  },
  {
    number: "05",
    slug: "land-development-planning",
    title: "Land Development & Planning",
    short: "Supporting the evaluation and planning of land development opportunities.",
    description:
      "We help evaluate what a parcel could become, working alongside surveyors, planners and engineers you appoint.",
    points: ["Feasibility framing", "Parcel planning input", "Consultant coordination", "Phasing considerations"],
    image: "/images/aerial/dhabeji.webp",
  },
];
