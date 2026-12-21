import { redirect } from "next/navigation";

// (the Drill team page is the Teams page now)
export default function Drill() {
  redirect("/teams");
}
