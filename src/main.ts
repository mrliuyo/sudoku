import { SudokuApp } from './ui/SudokuApp';

const app = new SudokuApp(document.getElementById('app')!);
app.mount().catch(console.error);
import.meta.hot?.dispose(() => app.destroy());
if (import.meta.env.DEV) (window as unknown as { sudoku: SudokuApp }).sudoku = app; // dev-only handle for testing
