import { redirect } from "next/navigation";

// Campus app home. For now it opens the only module.
export default function Home() {
  redirect("/lost-found");
}
