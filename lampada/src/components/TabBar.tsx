import { NavLink } from 'react-router-dom'
import { IconChat, IconGear, IconPray, IconSearch, IconSun } from './icons'

const tabs = [
  { to: '/', label: 'Hoje', Icon: IconSun, end: true },
  { to: '/buscar', label: 'Buscar', Icon: IconSearch, end: false },
  { to: '/conversa', label: 'Conversar', Icon: IconChat, end: false },
  { to: '/oracoes', label: 'Orações', Icon: IconPray, end: false },
  { to: '/ajustes', label: 'Ajustes', Icon: IconGear, end: false },
]

export default function TabBar() {
  return (
    <nav className="tabbar">
      <div className="inner">
        {tabs.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
