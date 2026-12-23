import { permanentRedirect } from "next/navigation";

/** Colleges are communities now: the Colleges filter in Find communities. */
export default function InstitutionsPage() {
  permanentRedirect("/communities?kind=college");
}
