module.exports = {
  content: ['./public/*.{html,js}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#F7F6F2',
        surface: '#FFFFFF',
        ink: '#1E293B',
        sage: {
          50: '#F0F7F6',
          100: '#DCECE9',
          500: '#3D8279',
          600: '#2D6A62',
          700: '#23544D',
        },
        caution: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          600: '#D97706',
          700: '#B45309',
        }
      }
    }
  }
};
