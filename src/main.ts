import './style.css';
import { mountCalculator } from './ui/mount';

const root = document.querySelector<HTMLElement>('#app');

if (root) {
  mountCalculator(root);
} else {
  console.error('Calculator: mount element #app was not found.');
}
