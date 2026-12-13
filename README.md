# ApexLedger (Smart Personal Finance Manager)

- `frontend/`  React app (Vite). Every page keeps its own original CSS inside its feature folder.

There is no backend and no database to install. All data is saved in the browser (localStorage)
by `frontend/src/api.js`, which keeps the same functions the pages always used and re-creates the
old MySQL rules (balance checks, budget alerts, bill payment, transfers, group splitting).

## Run

```
cd frontend
npm install
npm run dev        # http://localhost:5173
```


## Good to know

- Data belongs to the browser you use. Another browser or device starts empty; clearing site data erases it.
- Group expenses: a friend must also have signed up **in the same browser** before you can add them by email.

