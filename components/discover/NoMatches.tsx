import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { Empty } from "@/components/social/PostList";

/** What every category's results get from Discover. */
export interface ResultsProps {
  q: string;
  /** The chosen city, or empty for all. */
  city: string;
  /** Clears the search box; the city stays. */
  onClear: () => void;
}

/** An empty list on Discover: a way out of the filters when there are any, and which city is shown. */
export function NoMatches({
  title,
  none,
  children,
  narrowed,
  city,
  onClear,
  start,
}: {
  /** While filters or a search are on. */
  title: string;
  /** Without them. */
  none: { title: string; text: string };
  children: ReactNode;
  narrowed: boolean;
  city?: string | undefined;
  onClear: () => void;
  /** Something to do when there is nothing at all to list. */
  start?: ReactNode;
}) {
  if (narrowed) {
    return (
      <Empty title={title}>
        <p>{children}</p>
        <Button variant="secondary" onClick={onClear}>
          Clear filters
        </Button>
      </Empty>
    );
  }
  return city ? (
    <Empty title={`Nothing in ${city} yet`}>
      <p>Change the city at the top to see more.</p>
    </Empty>
  ) : (
    <Empty title={none.title}>
      <p>{none.text}</p>
      {start}
    </Empty>
  );
}
