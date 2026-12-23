import { permanentRedirect } from "next/navigation";

/** Registering an institution is one of the two choices under New community. */
export default function NewInstitutionPage() {
  permanentRedirect("/communities/new/college");
}
