/** Runs `run` with `VERCEL_ENV` set (or unset), then restores the previous value. */
export const withVercelEnv = async <T>(
  value: string | undefined,
  run: () => T | Promise<T>
): Promise<T> => {
  const previous = process.env.VERCEL_ENV;
  if (value === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = value;
  try {
    return await run();
  } finally {
    if (previous === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous;
  }
};
