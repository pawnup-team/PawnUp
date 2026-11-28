/** Share a link: the phone's share sheet when there is one, else copy it. Returns what happened. */
export async function shareOrCopy(
  url: string,
  title: string,
  nav: Pick<Navigator, "clipboard"> &
    Partial<Pick<Navigator, "share">> = navigator
): Promise<"shared" | "copied" | "failed"> {
  if (typeof nav.share === "function") {
    try {
      await nav.share({ url, title });
      return "shared";
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return "failed"; // the person closed it
    }
  }
  try {
    await nav.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
