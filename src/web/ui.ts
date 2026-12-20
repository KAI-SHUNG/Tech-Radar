import { Radar, BookOpen, Search, ArrowUpRight, Bell, FileText, CalendarDays, Download, Link2, Braces, Layers, AudioLines, MousePointer2, Orbit, ListFilter, X, ChevronDown, History, Check, Settings2, ExternalLink, ChevronLeft, ChevronRight, Play, SquareArrowOutUpRight } from 'lucide'

const icons = {Radar,BookOpen,Search,ArrowUpRight,Bell,FileText,CalendarDays,Download,Link2,Braces,Layers,AudioLines,MousePointer2,Orbit,ListFilter,X,ChevronDown,History,Check,Settings2,ExternalLink,ChevronLeft,ChevronRight,Play,SquareArrowOutUpRight}
export function esc(v: string) {
  return v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
}
export function icon(name:keyof typeof icons, size=17) {
  const nodes = icons[name].map(([tag, attrs])=>
    '<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${nodes}</svg>`
}
