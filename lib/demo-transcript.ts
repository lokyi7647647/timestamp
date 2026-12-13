/**
 * Landing-page demo data: the transcript of "ALL of linear algebra in 7
 * minutes." (KoothBrush, youtu.be/QL4_4GAWvPs), one entry per sentence.
 *
 * Text comes from the provided transcript file, with obvious transcription
 * errors fixed ("Igen" -> "eigen", "nonp parallel" -> "non-parallel").
 * Each `start` was found by lining the transcript up, word by word, with the
 * video's own captions, then stepping back 0.5 s so playback begins just
 * before the first word. Chapter headings and very short sentences are joined
 * to the sentence that follows them.
 */

export const DEMO_CHAPTERS = [
  "Vectors & linear combinations",
  "Matrices",
  "Row reduction",
  "Independence, basis & dimension",
  "Linear transformations",
  "Determinants & inverses",
  "Eigenvectors & eigenvalues",
] as const;

export type TranscriptLine = {
  /** Seconds into the video where this sentence starts. */
  start: number;
  /** Index into DEMO_CHAPTERS. */
  chapter: number;
  text: string;
};

export const DEMO_TRANSCRIPT: TranscriptLine[] = [
  { start: 1.4, chapter: 0, text: "This is all of linear algebra in a nutshell." },
  { start: 2.6, chapter: 0, text: "Vectors and linear combinations. A vector is an ordered list of numbers." },
  { start: 9.0, chapter: 0, text: "You can think of it as a point in space or as an arrow starting at the origin and pointing somewhere." },
  { start: 16.7, chapter: 0, text: "You can add vectors and scale them." },
  { start: 20.1, chapter: 0, text: "When you do both, you create what's called a linear combination." },
  { start: 25.0, chapter: 0, text: "Now take two vectors in R2." },
  { start: 28.6, chapter: 0, text: "If they're not pointing in the same direction, their combinations can reach every point on the 2D plane." },
  { start: 36.4, chapter: 0, text: "In R3, three vectors that don't all lie on the same plane can reach all of 3D space." },
  { start: 44.6, chapter: 0, text: "This idea is called span, which tells you what portion of space a set of vectors can cover using only their combinations." },
  { start: 56.0, chapter: 1, text: "Matrices. Now suppose you have a system of linear equations." },
  { start: 61.7, chapter: 1, text: "Something like three equations with three unknowns." },
  { start: 65.5, chapter: 1, text: "Instead of writing each one out line by line, we can organize everything into a matrix equation." },
  { start: 72.7, chapter: 1, text: "In a matrix, each row represents an equation and each column lines up with a variable like X, Y, or Z." },
  { start: 82.8, chapter: 1, text: "So if a is the matrix of coefficients, x is the vector of unknowns and b is the vector of outputs, the system becomes Ax = b." },
  { start: 96.9, chapter: 1, text: "This equation means multiply matrix a by vector x to get vector b." },
  { start: 103.6, chapter: 1, text: "Here a acts like a transformation." },
  { start: 108.0, chapter: 1, text: "It takes an input vector X and maps it to a new vector B." },
  { start: 114.6, chapter: 1, text: "The goal is to figure out which X makes that mapping true." },
  { start: 121.0, chapter: 1, text: "This setup turns solving equations into solving for a vector and it's the starting point for everything else in linear algebra." },
  { start: 130.6, chapter: 2, text: "Row reduction and solutions. To solve our equation Ax = b, we use row operations to simplify the matrix into a cleaner form." },
  { start: 141.5, chapter: 2, text: "Row operations are just simple moves like swapping rows, scaling a row, or adding one row to another." },
  { start: 149.9, chapter: 2, text: "This process is called Gaussian elimination." },
  { start: 153.1, chapter: 2, text: "And if we go all the way, we reach reduced row echelon form, a version of the matrix that's as simple and readable as possible." },
  { start: 163.8, chapter: 2, text: "As we simplify our matrix, we look for pivot positions." },
  { start: 168.7, chapter: 2, text: "These are the first nonzero entries in each row after elimination." },
  { start: 174.3, chapter: 2, text: "Depending on what we find, there are three possibilities." },
  { start: 178.2, chapter: 2, text: "First, if every variable has a leading one in its column and there are no contradictions, we get a unique solution." },
  { start: 188.3, chapter: 2, text: "Second, if there are fewer pivot positions than variables, meaning some variables can take on any value, we get infinitely many solutions." },
  { start: 199.2, chapter: 2, text: "Lastly, if a row simplifies to something like 0 0 1, which means 0 equal 1, the system has no solution because that is a contradiction." },
  { start: 213.5, chapter: 3, text: "Independence, basis, and dimension. A set of vectors is linearly independent if none of them can be written as a linear combination of the others." },
  { start: 225.9, chapter: 3, text: "This matters because in any space, you want the smallest possible set of vectors that still spans the entire space." },
  { start: 235.2, chapter: 3, text: "That minimal independent set is called a basis." },
  { start: 240.1, chapter: 3, text: "In R2, a basis is any two non-parallel vectors." },
  { start: 245.8, chapter: 3, text: "In R3, it's any three vectors that don't lie in the same plane." },
  { start: 251.2, chapter: 3, text: "The number of vectors in a basis equals the dimension of the space." },
  { start: 258.6, chapter: 4, text: "Linear transformations. A matrix doesn't just solve equations." },
  { start: 264.9, chapter: 4, text: "It also defines a linear transformation." },
  { start: 268.9, chapter: 4, text: "It maps vectors from one space to another in a way that preserves two things. Vector addition and scalar multiplication." },
  { start: 280.3, chapter: 4, text: "That means if you know how the matrix transforms the basis vectors, you essentially know how it transforms the entire space." },
  { start: 291.6, chapter: 4, text: "Linear transformations can stretch, rotate, reflect or flatten space. and we study them to understand how systems behave." },
  { start: 303.4, chapter: 5, text: "Determinants and inverses. The determinant of a square matrix tells you whether a transformation preserves volume, reverses orientation, or collapses space entirely." },
  { start: 318.4, chapter: 5, text: "If the determinant is zero, the transformation squashes space into a lower dimension and the matrix has no inverse." },
  { start: 328.4, chapter: 5, text: "If the determinant is non zero, you can reverse the transformation using an inverse matrix." },
  { start: 336.0, chapter: 5, text: "That means that you can solve Ax = b by doing x is equal to a inverse b." },
  { start: 346.5, chapter: 5, text: "Inversion only works when the transformation keeps the full dimensionality intact." },
  { start: 354.7, chapter: 6, text: "Eigenvectors and eigenvalues. Some vectors when transformed by a matrix don't change direction." },
  { start: 363.1, chapter: 6, text: "They just get scaled. These are called eigenvectors." },
  { start: 367.8, chapter: 6, text: "And the amount they're scaled by, that's the eigenvalue." },
  { start: 373.1, chapter: 6, text: "Eigenvectors and eigenvalues tell us the invariant directions of a transformation." },
  { start: 379.8, chapter: 6, text: "That is the directions that stay aligned even as their magnitude changes." },
  { start: 385.5, chapter: 6, text: "This is a powerful idea. It appears in fields like stability analysis, facial recognition and even principal component analysis in data science." },
  { start: 399.4, chapter: 6, text: "And that's it. Again, some details were left out, but if you thought you could master linear algebra in this short video, then you're absolutely nuts." },
];
