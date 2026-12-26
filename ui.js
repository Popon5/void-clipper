/* CHOICE BUTTONS */
document.querySelectorAll(".chips").forEach((group) => {
  const chips = group.querySelectorAll(".chip");
  const isTabs = group.id === "useMarkers";

  const select = (chip) => {
    chips.forEach((c) => c.classList.toggle("on", c === chip));
    const value = chip.getAttribute("data-value");
    if (isTabs) group.checked = value === "1";
    else group.value = value;
  };
  select(group.querySelector(".on"));

  chips.forEach((chip) => {
    const pick = () => {
      select(chip);
      group.dispatchEvent(new Event("change"));
    };
    chip.addEventListener("click", pick);
    chip.addEventListener("keydown", (e) => e.key === "Enter" && pick());
  });
});

/* CREATE BUTTON */
const createButton = document.getElementById("create");
let busy = false;
Object.defineProperty(createButton, "disabled", {
  get: () => busy,
  set: (value) => {
    busy = value;
    createButton.classList.toggle("busy", value);
    createButton.textContent = value ? "Creating..." : "Create clips";
  },
});
createButton.addEventListener("keydown", (e) => e.key === "Enter" && createButton.click());
