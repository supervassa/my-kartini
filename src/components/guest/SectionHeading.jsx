
// Judul section yang dipakai bersama di landing page: eyebrow kecil, judul, dan deskripsi.
// invert = true dipakai di latar gelap (navy).
const SectionHeading = ({
  eyebrow,
  title,
  desc,
  invert = false,
  className = "mb-10",
}) => {
  return (
    <div className={`max-w-2xl ${className}`}>
      {eyebrow && (
        <p
          className={`text-xs font-bold uppercase tracking-[0.18em] ${
            invert ? "text-red-400" : "text-red-600 dark:text-red-400"
          }`}
        >
          {eyebrow}
        </p>
      )}
      <h2
        className={`mt-2 text-2xl md:text-3xl font-extrabold tracking-tight ${
          invert ? "text-white" : "text-[#0b1f3d] dark:text-white"
        }`}
      >
        {title}
      </h2>
      {desc && (
        <p
          className={`mt-3 leading-relaxed ${
            invert ? "text-slate-300" : "text-gray-600 dark:text-slate-300"
          }`}
        >
          {desc}
        </p>
      )}
    </div>
  );
};

export default SectionHeading;
