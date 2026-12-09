const clients = new Set();
export function addSseClient(client) {
    clients.add(client);
    return () => {
        clients.delete(client);
    };
}
export function broadcast(event) {
    const payload = JSON.stringify(event);
    for (const client of clients) {
        const isAdmin = client.role === "admin";
        const isTargetEmployee = client.role === "employee" &&
            (event.audience === client.userId ||
                ((event.audience === undefined || event.audience === "all") &&
                    (!event.employeeId || event.employeeId === client.userId)));
        if (!isAdmin && !isTargetEmployee)
            continue;
        try {
            const res = client.send(event.type, payload);
            if (res && typeof res.catch === "function") {
                res.catch(() => {
                    clients.delete(client);
                });
            }
        }
        catch {
            clients.delete(client);
        }
    }
}
