import styles from './App.module.css'
import BrainScene from './brain/BrainScene'

export default function App() {
  return (
    <main className={styles.main}>
      <header className={styles.intro}>
        <h1 className={styles.name}>Rosana</h1>
        <p className={styles.role}>Android developer · Kotlin</p>
      </header>
      <BrainScene />
    </main>
  )
}
