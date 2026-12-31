import type { Metadata } from "next";
import { tabMetadata } from "../load";
import { BudgetScreen } from "./screen";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tabMetadata((await params).id, "Budget");
}

export default async function BudgetPage({ params }: Props) {
  const { id } = await params;
  return <BudgetScreen key={id} id={id} />;
}
