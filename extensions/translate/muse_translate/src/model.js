function execute() {
    return Response.success([
        {
            id: "muse",
            name: "Muse",
            description: "Trợ lý Muse trên tài khoản muse.ai của bạn",
            isNetworkRequired: true
        }
    ]);
}
