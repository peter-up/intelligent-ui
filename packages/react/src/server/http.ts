const loopback = /^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i;

export function validateModelURL(input: string) {
  const url = new URL(input);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" &&
      !(url.protocol === "http:" && loopback.test(url.host)))
  ) {
    throw Error(
      "Model URL must use HTTPS or loopback HTTP without credentials, query or fragment.",
    );
  }
  return url.href.replace(/\/$/, "");
}
