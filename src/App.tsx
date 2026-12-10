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
      <footer className={styles.credit}>
        Cortex adapted from <a href="https://brainder.org/research/brain-for-blender/">Brain for Blender</a> by Anderson Winkler
        {' · '}<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>
      </footer>
    </main>
  )
}
