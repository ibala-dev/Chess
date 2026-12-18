interface ImageProps {
  src: string;
  width?: string;
  height?: string;
  alt?: string;
}

export function Image({
  src,
  width = "100%",
  height = "auto",
  alt = "Image",
}: ImageProps) {
  return (
    <img
      src={src}
      alt={alt}
      style={{ width, height, objectFit: "contain" }}
    />
  );
}
