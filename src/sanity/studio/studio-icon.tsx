/** The JCTEF mark (src/app/icon.png, served at /icon.png), for the Studio's top bar. */
export function StudioIcon() {
  // eslint-disable-next-line @next/next/no-img-element -- the Studio renders this outside next/image.
  return <img src="/icon.png" alt="" width={25} height={25} style={{ display: "block", borderRadius: 4 }} />;
}
