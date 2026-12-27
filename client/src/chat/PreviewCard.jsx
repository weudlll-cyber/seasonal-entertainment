// ============================================================
// File:        PreviewCard.jsx
// Path:        client/src/chat/PreviewCard.jsx
// Project:     Seasonal Entertainment
// Description: The compact link preview under a chat message: image (in a room fetched and
//              stored by the server, so it loads from this site; in a direct message inline
//              data inside the encrypted message), site name, title as the link, description.
//              All text arrives as plain text and is rendered as text, never as HTML. The image
//              is { url, width, height } (a room) or the data URL itself (a direct message).
// ============================================================

export default function PreviewCard({ preview }) {
  const site = preview.siteName ?? new URL(preview.url).hostname;
  const image = typeof preview.image === 'string' ? { url: preview.image } : preview.image;
  return (
    <aside className="chat-preview" aria-label={`Link preview: ${preview.title ?? site}`}>
      {image && (
        <img
          className="chat-preview__image"
          src={image.url}
          alt={`Image from ${site}`}
          width={image.width}
          height={image.height}
          loading="lazy"
        />
      )}
      <div className="chat-preview__text">
        <p className="chat-preview__site">{site}</p>
        <a
          className="chat-preview__title"
          href={preview.url}
          target="_blank"
          rel="nofollow noopener noreferrer ugc"
        >
          {preview.title ?? preview.url}
        </a>
        {preview.description && <p className="chat-preview__description">{preview.description}</p>}
      </div>
    </aside>
  );
}
