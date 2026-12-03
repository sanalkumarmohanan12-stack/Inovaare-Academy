import styles from "./player.module.css";

export type Instructor = { name: string; photo: string | null };

/** The instructor's face, or first letter. It lights up while they speak. */
export function Portrait({ instructor, speaking }: { instructor: Instructor; speaking: boolean }) {
  const { name, photo } = instructor;
  return (
    <div aria-hidden="true" className={styles.portrait} data-speaking={speaking ? "" : undefined}>
      {photo ? (
        // The media route needs the learner's cookies, which Next's image optimizer doesn't send.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" draggable={false} />
      ) : (
        <span>{name[0]}</span>
      )}
    </div>
  );
}
