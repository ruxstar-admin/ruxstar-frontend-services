import type { Metadata } from "next";
import { tabMetadata } from "../load";
import { HeadsScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "Heads");
}

export default async function HeadsPage({ params }: Props) {
  const { id } = await params;
  return <HeadsScreen key={id} id={id} />;
}
