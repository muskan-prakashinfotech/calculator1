import './style.css';
import { createKeydownHandler } from './ui/keyboard';
import { mountCalculator } from './ui/mount';

const root = document.querySelector<HTMLElement>('#app');

if (root) {
  const calculator = mountCalculator(root);
  // One listener for the whole page, so keys work wherever the focus is (outside text fields).
  document.addEventListener('keydown', createKeydownHandler(calculator));
} else {
  console.error('Calculator: mount element #app was not found.');
}
