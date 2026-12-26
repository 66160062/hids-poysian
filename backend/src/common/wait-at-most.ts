/** Resolves when every promise has settled, or after `ms`. Never rejects. */
export const waitAtMost = async (
  ms: number,
  promises: Iterable<Promise<unknown>>,
): Promise<void> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  await Promise.race([Promise.allSettled(promises), timeout]);
  clearTimeout(timer);
};
