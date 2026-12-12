export const DEFAULT_STATEMENT_TERMS = [
  "a. Semua perangkat keras yang digunakan dalam rangka dinas bagi pekerja di PT Kereta Api Indonesia (Persero) merupakan milik Perusahaan dan harus terinstall perangkat lunak yang berlisensi milik Perusahaan.",
  "b. Pekerja DILARANG melakukan installasi perangkat lunak tidak berlisensi atau bajakan pada perangkat keras Perusahaan, installasi perangkat lunak berlisensi milik Perusahaan dapat menghubungi unit Sistem Informasi di Daop/Divre/Balai Yasa atau unit IT Operation untuk unit kerja kantor pusat.",
  "c. Penggunaan perangkat lunak tidak berlisensi atau bajakan dapat membawa virus atau malware yang menimbulkan risiko keamanan dan memberikan citra negatif bagi Perusahaan.",
  "d. Pelanggaran terhadap penggunaan perangkat lunak tidak berlisensi atau bajakan dapat berakibat sanksi mulai dari denda hingga berisiko tuntutan hukum sesuai dengan peraturan perundang-undangan yang berlaku terkait Hak Cipta.",
].join("\n");

export function getStatementTerms(value?: string | null) {
  const terms = value?.trim();
  return terms && !terms.startsWith("CONTOH LOKAL -")
    ? terms
    : DEFAULT_STATEMENT_TERMS;
}
