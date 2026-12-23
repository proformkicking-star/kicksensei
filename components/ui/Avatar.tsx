/** Circle with a gold ring. Shows the photo, or a placeholder label. */
export default function Avatar({ src, size = 120, alt = 'Profile photo', placeholder = 'Profile photo' }: { src?: string | null; size?: number; alt?: string; placeholder?: string }) {
  return (
    <div className="pf-avatar" style={{ width: size, height: size }}>
      {src ? <img src={src} alt={alt} /> : <span style={{ padding: 8, fontSize: Math.max(11, Math.round(size * 0.12)) }}>{placeholder}</span>}
    </div>
  )
}
