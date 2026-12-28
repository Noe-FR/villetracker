import type { DepartementData } from "@/src/types";
import { CLASSEMENTS, CarteClassement } from "../Sections";
import { TableauCommunes } from "../TableauCommunes";
import { CarteCommunes } from "../CarteCommunes";
import { SectionTitle } from "../ui";

export function OngletClassement({ d }: { d: DepartementData }) {
  const dispo = CLASSEMENTS.filter((c) => d.classements[c.cle]);
  return (
    <div className="space-y-8">
      <CarteCommunes d={d} />
      {dispo.length > 0 && (
        <section>
          <SectionTitle title="Palmarès des communes" sub="Les 5 premières et les 5 dernières pour chaque indicateur" />
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {dispo.map((c) => <CarteClassement key={c.cle} d={d} cle={c.cle} />)}
          </div>
        </section>
      )}
      <section>
        <SectionTitle title="Toutes les communes" sub="Triez par colonne ou recherchez une commune" />
        <TableauCommunes communes={d.communes} />
      </section>
    </div>
  );
}
