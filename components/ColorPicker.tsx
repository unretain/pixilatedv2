'use client';

const COLORS = [
  { hex: '#FFFFFF', name: 'White' },
  { hex: '#000000', name: 'Black' },
  { hex: '#FF0000', name: 'Red' },
  { hex: '#00FF00', name: 'Green' },
  { hex: '#0000FF', name: 'Blue' },
  { hex: '#FFFF00', name: 'Yellow' },
  { hex: '#FF00FF', name: 'Magenta' },
  { hex: '#C0C0C0', name: 'Silver' },
  { hex: '#808080', name: 'Gray' },
  { hex: '#FF69B4', name: 'Pink' },
  { hex: '#FFA500', name: 'Orange' },
  { hex: '#A52A2A', name: 'Brown' },
  { hex: '#800080', name: 'Purple' },
  { hex: '#00FFFF', name: 'Cyan' },
  { hex: '#008080', name: 'Teal' },
  { hex: '#FFC0CB', name: 'Light Pink' },
];

interface ColorPickerProps {
  selectedColor: number;
  onColorSelect: (index: number) => void;
}

export function ColorPicker({ selectedColor, onColorSelect }: ColorPickerProps) {
  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <h3 className="font-semibold mb-3">Colors</h3>
      <div className="grid grid-cols-4 gap-2">
        {COLORS.map((color, index) => (
          <button
            key={index}
            onClick={() => onColorSelect(index)}
            className={`w-10 h-10 rounded border-2 transition-all ${
              selectedColor === index
                ? 'border-white scale-110'
                : 'border-gray-600 hover:border-gray-400'
            }`}
            style={{ backgroundColor: color.hex }}
            title={color.name}
          />
        ))}
      </div>
      <p className="text-gray-400 text-sm mt-3">
        Selected: {COLORS[selectedColor].name}
      </p>
    </div>
  );
}
