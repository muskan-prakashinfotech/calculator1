const root = document.querySelector<HTMLElement>('#app');

if (root) {
  const heading = document.createElement('h1');
  heading.textContent = 'Calculator';
  const note = document.createElement('p');
  note.textContent = 'Coming soon.';
  root.replaceChildren(heading, note);
} else {
  console.error('Calculator: mount element #app was not found.');
}
