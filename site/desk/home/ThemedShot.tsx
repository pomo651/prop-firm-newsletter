import Image from "next/image";

// A product screenshot in all four looks (light/dark × orange/green); CSS shows the one that
// matches the reader's Appearance and accent (desk.css, .dq-themed). Files: <name>-<theme>-<accent>.png
// in public/deskhq/home/, taken without the site top bar. Hidden ones are lazy, so they don't load.
const LOOKS = ["light-orange", "light-green", "dark-orange", "dark-green"] as const;

export function ThemedShot({ name, alt, width, height }: { name: string; alt: string; width: number; height: number }) {
  return (
    <>
      {LOOKS.map((look) => (
        <Image key={look} className={`dq-themed ${look}`} src={`/deskhq/home/${name}-${look}.png`} alt={alt} width={width} height={height} />
      ))}
    </>
  );
}
