import { sys } from 'cc';
export class DisplayPrefs {
    private static reduced: boolean | undefined;
    static get simple(): boolean {
        return this.reduced ?? (this.reduced = sys.localStorage.getItem('bc_simple_effects') === '1');
    }
    static set simple(value: boolean) {
        this.reduced = value;
        sys.localStorage.setItem('bc_simple_effects', value ? '1' : '0');
    }
}
